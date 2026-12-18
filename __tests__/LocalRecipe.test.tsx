import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {vi} from 'vitest';
import IngredientListView from '../components/IngredientListView';

describe('Local recipe workflow',()=>{
  afterEach(()=>{delete (window as unknown as {electron?: unknown}).electron;});
  it('generates a real structured recipe through the desktop bridge without credits',async()=>{
    const recipe={dishName:'Ginger chicken rice',description:'Quick dinner',prepTime:'15 min',cookTime:'20 min',ingredients:[{amount:'1 cup',name:'rice'}],instructions:['Cook rice.']};
    const generate=vi.fn().mockResolvedValue({ok:true,value:{text:JSON.stringify(recipe)}});
    Object.defineProperty(window,'electron',{value:{ai:{generate}},configurable:true});
    render(<IngredientListView onProfileGenerated={vi.fn()}/>);
    await userEvent.click(screen.getByRole('button',{name:'Generate Recipe'}));
    expect(await screen.findByText(recipe.dishName)).toBeInTheDocument();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0].config.responseSchema).toBeDefined();
  });
  it('shows the provider error rather than blaming the JSON format',async()=>{
    const message='Cannot reach Ollama at 127.0.0.1:11434.';
    Object.defineProperty(window,'electron',{value:{ai:{generate:vi.fn().mockResolvedValue({ok:false,error:message})}},configurable:true});
    render(<IngredientListView onProfileGenerated={vi.fn()}/>);
    await userEvent.click(screen.getByRole('button',{name:'Generate Recipe'}));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });
});
